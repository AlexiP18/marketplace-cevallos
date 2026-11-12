import {Table, TableBody, TableCell, TableHead, TableHeader, TableRow} from '@/components/ui/table';
import {Skeleton} from '@/components/ui/skeleton';

export default function OrdersLoading() {
    return (
        <div>
            <Skeleton className="mb-6 h-9 w-48"/>

            <div className="border rounded-lg">
                <Table>
                    <TableHeader className="bg-muted">
                        <TableRow>
                            <TableHead><Skeleton className="h-4 w-24"/></TableHead>
                            <TableHead><Skeleton className="h-4 w-14"/></TableHead>
                            <TableHead><Skeleton className="h-4 w-14"/></TableHead>
                            <TableHead><Skeleton className="h-4 w-14"/></TableHead>
                            <TableHead className="text-right"><Skeleton className="ml-auto h-4 w-14"/></TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {Array.from({length: 5}).map((_, i) => (
                            <TableRow key={i}>
                                <TableCell>
                                    <Skeleton className="h-9 w-32"/>
                                </TableCell>
                                <TableCell>
                                    <Skeleton className="h-4 w-24"/>
                                </TableCell>
                                <TableCell>
                                    <Skeleton className="h-6 w-20"/>
                                </TableCell>
                                <TableCell>
                                    <Skeleton className="h-4 w-16"/>
                                </TableCell>
                                <TableCell className="text-right">
                                    <Skeleton className="h-4 w-20 ml-auto"/>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}
